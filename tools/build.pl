# Wikipedia articles + Wikidata -> tools/raw/players.json. Run from the project root.
#
# A club only counts if the player made a league appearance for it in a season it spent in the Premier League. In order:
# 1. the career table in their article, season by season. This is exact, and covers most players.
# 2. the infobox, which only gives years. A season strictly inside the years counts.
# 3. a season at the edge of those years (a loan in "2011" could be 2010-11 or 2011-12) is settled by Wikidata's dates.
# If none of these settles it, the club is written to "m" (maybe). Games never mark a "maybe" answer right or wrong.
use strict; use warnings; use utf8; use lib 'tools'; use Wiki; use JSON::PP; use Unicode::Normalize;
binmode STDOUT,':utf8'; binmode STDERR,':utf8';
sub slurp { open my $f,'<:raw',$_[0] or die "$_[0]: $!"; local $/; decode_json(<$f>) }
sub rd { slurp($_[0])->{results}{bindings} }
my (%pl,%byq);
for (@{rd('tools/raw/seasons.json')}) { my $n=cname($_->{clubLabel}{value}); $pl{$n}{$_->{year}{value}}=1; $byq{($_->{club}{value}=~/(Q\d+)$/)[0]}=$n }
my ($sec,$min,$hr,$dd,$mm,$yy)=localtime; my $SEASON=$yy+1900-($mm+1<8?1:0); # e.g. 2026 for 2026-27
{ open my $f,"<:utf8","tools/raw/seasons_extra.tsv" or die "run fetch_seasons.sh first"; while(<$f>){chomp; my ($y,$c)=split /\t/; $pl{cname($c)}{$y}=1} }
for my $y (1992..$SEASON) { my $n=grep{$pl{$_}{$y}}keys %pl; my $want=$y<1995?22:20; die "$y has $n clubs, not $want" if $n!=$want }
my (%wd,%when);
for my $f (glob 'tools/raw/people/who_*.json') { for (@{rd($f)}) { my ($q)=$_->{p}{value}=~/(Q\d+)$/; $wd{$q}={links=>$_->{links}{value},nat=>[split /\|/,$_->{nat}{value}//''],sn=>[split /\|/,$_->{sport}{value}//''],pos=>$_->{pos}{value}//''} } }
# dates that are at least exact to the month, as months since year 0
sub month { my ($v,$p)=@_; return unless $v && ($p->{value}//0)>=10; my ($y,$m)=$v->{value}=~/^(\d{4})-(\d\d)/ or return; $y*12+$m-1 }
for my $f (glob 'tools/raw/people/spells_*.json') { for (@{rd($f)}) { my ($q)=$_->{p}{value}=~/(Q\d+)$/; my ($c)=$_->{club}{value}=~/(Q\d+)$/; my ($s,$e)=(scalar month($_->{start},$_->{sp}),scalar month($_->{end},$_->{ep})); push @{$when{$q}{$byq{$c}}},[$s,$e] if defined $s||defined $e } }
# Did a spell with these dates take in part of season y? 1 yes, 0 no, undef not known. Seasons run from mid-August to mid-May.
sub edge { my ($q,$c,$y,$a,$b)=@_; for (@{$when{$q}{$c}||[]}) { my ($s,$e)=@$_; next if defined $s && int($s/12)!=$a or defined $e && defined $b && int($e/12)!=$b;
    if ($y==$a-1) { next unless defined $s; return ($s<=($y+1)*12+2?1:$s>=($y+1)*12+4?0:undef) } # joined by March: yes; from May: no
    if (defined $b && $y==$b) { next unless defined $e; return ($e>=$y*12+9?1:$e<=$y*12+6?0:undef) } } undef } # left in October or later: yes; by July: no
sub grp { my $p=lc shift; my @g; for (split m{[,/;|&•·]|<br[^>]*>| and | or },$p) { my $g=/goal/?'GK':/midfield|playmaker|wing half/?'MF':/winger|forward|striker/?'FW':/back|defen|sweeper|half/?'DF':undef; push @g,$g if $g && !grep{$_ eq $g}@g } @g }
# sides that say which country someone is from, but aren't its full national team
my $SIDE=qr/\s+(?:semi-?pro\w*|school\w*|juniors?|futures|A2|A'|universiade)\b.*/i;
# one name for each country, or nothing if it isn't one
sub country { my $nat=shift; $nat=~s{$SIDE}{}; $nat={Welsh=>"Wales","Isle of Wight"=>"England"}->{$nat}//$nat; $nat=~s{^Kingdom of (?:the )?(Netherlands|Denmark)$}{$1}; $nat=~s{^People's Republic of China$}{China}; $nat=~s{\s*(?:\{\{|/).*}{}; $nat=~s{ men's$}{}; $nat={"East Germany"=>"Germany","West Germany"=>"Germany","China PR"=>"China","DR Congo"=>"Democratic Republic of the Congo","Congo DR"=>"Democratic Republic of the Congo","Congo"=>"Republic of the Congo","Macedonia"=>"North Macedonia","The Gambia"=>"Gambia","FR Yugoslavia"=>"Serbia","Yugoslavia"=>"Serbia","Serbia and Montenegro"=>"Serbia","Türkiye"=>"Turkey","USA"=>"United States","Czechia"=>"Czech Republic","Korea Republic"=>"South Korea","Côte d'Ivoire"=>"Ivory Coast"}->{$nat}//$nat; $nat=~s{^West Germany$}{Germany}; $nat=~s{^Granada$}{Grenada}; $nat=~s{^\s+|\s+$}{}g; $nat="South Africa" if $nat eq "South African"; return undef if $nat=~/Football League|United Kingdom|Euskal|Basque|Catalonia/; $nat }
sub asc { sort { $a<=>$b } @_ }
# who Wikipedia lists as having played in the league, and clubs settled by hand from a source
my %listed; { open my $f,'<:utf8','tools/raw/category.txt' or die; while (<$f>) { chomp; $listed{$_}=1 } }
my (%settled,%usedfix); { open my $f,'<:utf8','tools/settled.tsv' or die; while (<$f>) { chomp; next if /^#|^\s*$/; my ($t,$c,$y)=split /\t/; die "settled.tsv: no such Premier League club: $c\n" unless $pl{$c}; my @y=$y eq 'no'?():map{$_+0}split /,/,$y; for (@y) { die "settled.tsv: $c weren't in the Premier League in $_\n" unless $pl{$c}{$_} } $settled{$t}{$c}=\@y } }
my (%seen,@out,%n,@doubt); my $dec=JSON::PP->new;
for my $f (sort glob 'tools/raw/wiki/*.tsv') { open my $h,'<:utf8',$f or die; while (<$h>) { chomp; my ($asked,$t,$q,$js)=split /\t/,$_,4;
    next if $seen{$t}++; $n{articles}++; my $d=$dec->decode($js); my $x=$d->{lead}; my %i;
    $x=~s{national_(team|years|caps|goals)(\d)}{national$1$2}g; # spelling variant of the same fields
    $x=~s{\|\s*((?:(?:national)?(?:years|clubs|caps|goals)|nationalteam)\d+\s*=)}{\n| $1}g; # some infoboxes put a whole row on one line
    while ($x=~/^\s*\|\s*([a-z_]+\d*)\s*=[ \t]*(.*?)\s*$/gmi) { my ($k,$v)=(lc $1,$2); $i{$k}=$v unless length($i{$k}//"") }
    # the career table: club -> season -> [games, goals], and which seasons it covers
    my (%tab,%all); for (seasons_table($d->{stats})) { my ($c,$y,$div,$ap,$g)=@$_; push @{$all{$c}},[$y,$ap,$g]; next unless $pl{$c} && $pl{$c}{$y} && $div!~/women|under|U\d\d|reserve|\b2\b/i; my $r=$tab{$c}{$y}//=[0,0]; $r->[0]+=$ap; $r->[1]=defined $g&&defined $r->[1]?$r->[1]+$g:undef }
    my (@s,@m,%used); my $all=1;
    for my $k (1..40) { my $c=$i{"clubs$k"}; next unless defined $c && $c=~/\S/;
      my ($link)=$c=~/\[\[([^|\]]+)/; $link//=plain($c); next if $link=~/reserve|academy|women/i; my $n=cname($link); next unless $pl{$n};
      my $y=plain($i{"years$k"}); my @y=$y=~/(\d{4})/g; next unless @y; my ($a,$b)=@y[0,-1]; my $cur=$y=~/[–-]\s*$/; $b=$SEASON+1 if $cur;
      $b="$1$2" if !$cur && @y==1 && $y=~/^(\d\d)\d\d\s*[–-]\s*(\d\d)$/;
      next if $b<1992 || $b<$a; my ($ap)=plain($i{"caps$k"})=~/(\d+)/; my ($g)=plain($i{"goals$k"})=~/(\d+)/; my $last=$cur?$SEASON:$b;
      my $loan=$c=~/loan/i?1:0; my $sp={c=>$n,a=>$a+0,b=>$cur?JSON::PP::null:$b+0,loan=>$loan};
      if ($all{$n}) { # the table knows this club: take its seasons that fall in these years and nobody else has
        my @ys=grep{$tab{$n}{$_} && !$used{$n}{$_}}($a-1)..$last; my @other=grep{my $o=$_; $o!=$k && ($i{"clubs$o"}//'')=~/\Q$link\E/}1..40;
        # someone with two spells at a club: leave an edge season to the other spell if it fits that one better
        if (@other) { @ys=grep{ my $s=$_; ($s>=$a && ($s<$b || $a==$b)) || !grep{ my @o=plain($i{"years$_"})=~/(\d{4})/g; @o && $s>=$o[0] && $s<$o[-1] }@other }@ys }
        $used{$n}{$_}=1 for @ys; my @got=grep{$tab{$n}{$_}[0]>0}@ys;
        if (!@got) { my $sum=0; $sum+=$_->[1] for grep{$_->[0]>=$a-1 && $_->[0]<=$last}@{$all{$n}}; if (!@other && ($ap//0)>$sum && grep{$pl{$n}{$_}}$a..$last) { push @m,$sp; $all=0; $n{oldtable}++ } next } # the table is older than the infobox
        my ($A,$G)=(0,0); for (@got) { $A+=$tab{$n}{$_}[0]; $G=defined $G&&defined $tab{$n}{$_}[1]?$G+$tab{$n}{$_}[1]:undef }
        # the table and the infobox should agree on the total; if not, the numbers aren't shown
        my $sum=0; $sum+=$_->[1] for grep{$_->[0]>=$a-1 && $_->[0]<=$last}@{$all{$n}}; my $ok=$cur||@other||!defined $ap||abs($sum-$ap)<=1; $n{tablediff}++ unless $ok; push @doubt,"$t: $n table $sum, infobox $ap" unless $ok;
        push @s,{%$sp,ap=>$A,g=>defined $G?$G:JSON::PP::null,x=>$ok&&defined $G?1:0,y=>[map{[$_,$tab{$n}{$_}[0],$tab{$n}{$_}[1]]}@got]}; $all=0 unless $ok&&defined $G; next }
      next if defined $ap && $ap==0; # never played
      my @in=grep{$pl{$n}{$_}}$a..($cur?$SEASON:$b-1); my (@yes,@maybe); for my $s ($a-1,$cur?():$b) { next unless $pl{$n}{$s} && $s<=$SEASON; my $e=edge($q,$n,$s,$a,$cur?undef:$b); defined $e ? ($e && push @yes,$s) : push @maybe,$s }
      # a one-year spell at a club that was up both seasons it could belong to: certain, though not which season
      my $both=$a==$b && $pl{$n}{$a-1} && $pl{$n}{$a};
      if (!@in && !@yes && !$both) { if (@maybe) { push @m,$sp; $all=0 } next }
      if (!defined $ap) { push @m,$sp; $all=0; next } # nothing to show they ever played
      next if defined $g && defined $ap && $g>$ap; # vandalised
      # exact if every season it could touch was in the Premier League
      my @touch=(@in,@yes,@maybe); my %pls=map{$_=>1}@touch; my $exact=!grep{!$pl{$n}{$_} && !defined edge($q,$n,$_,$a,$cur?undef:$b)}grep{$_==$a-1||(!$cur&&$_==$b)}($a-1)..$last; $exact=0 if grep{!$pl{$n}{$_}}$a..($cur?$SEASON:$b-1); for my $s ($a-1,$cur?():$b) { my $e=edge($q,$n,$s,$a,$cur?undef:$b); $exact=0 if $e && !$pl{$n}{$s} }
      $all=0 unless $exact && defined $ap && defined $g;
      push @s,{%$sp,ap=>defined $ap?$ap+0:JSON::PP::null,g=>defined $g?$g+0:JSON::PP::null,x=>$exact&&defined $ap&&defined $g?1:0,y=>[asc(@in,@yes)]};
    }
    # clubs in the career table that the infobox leaves out
    for my $c (sort keys %tab) { next if grep{$_->{c} eq $c}@s; my @got=sort{$a<=>$b}grep{$tab{$c}{$_}[0]>0 && !$used{$c}{$_}}keys %{$tab{$c}}; next unless @got; $n{tableonly}++; my ($A,$G)=(0,0); for (@got) { $A+=$tab{$c}{$_}[0]; $G+=$tab{$c}{$_}[1]//0 }
      push @s,{c=>$c,a=>$got[0],b=>$got[-1]==$SEASON?JSON::PP::null:$got[-1]+1,ap=>$A,g=>$G,x=>1,y=>[map{[$_,@{$tab{$c}{$_}}]}@got]} }
    # a loan that became a transfer is one spell
    { my @j; for my $o (sort { ($a->{y}[0]&&ref $a->{y}[0]?$a->{y}[0][0]:$a->{a})<=>($b->{y}[0]&&ref $b->{y}[0]?$b->{y}[0][0]:$b->{a}) || $a->{a}<=>$b->{a} } @s) { my $l=(grep{$_->{c} eq $o->{c}}@j)[-1];
      if ($l && defined $l->{b} && $l->{b}>=$o->{a} && (!$l->{loan} || !$o->{loan}) && (!@{$l->{y}}||!@{$o->{y}}||ref $l->{y}[0] eq ref $o->{y}[0])) { $l->{b}=$o->{b}; $l->{ap}+=$o->{ap}; $l->{g}=defined $l->{g}&&defined $o->{g}?$l->{g}+$o->{g}:undef; $l->{x}&&=$o->{x}; $l->{loan}=0; my %have=map{(ref $_?$_->[0]:$_)=>1}@{$l->{y}}; push @{$l->{y}},grep{!$have{ref $_?$_->[0]:$_}}@{$o->{y}} } else { push @j,$o } } @s=@j }
    for my $c (sort keys %{$settled{$t}||{}}) { my @y=@{$settled{$t}{$c}}; $usedfix{"$t $c"}=1; @m=grep{$_->{c} ne $c}@m; @s=grep{$_->{c} ne $c}@s; push @s,{c=>$c,a=>$y[0],b=>$y[-1]+1,ap=>1,g=>JSON::PP::null,x=>0,y=>[@y]} if @y }
    # Without a season table, a long spell that was mostly in other divisions doesn't show they played in the Premier League season.
    # Keep the club only if there were too many games to fit elsewhere, or a fair share (15 or more) would fall in the Premier League. Otherwise it's a maybe.
    if (@s+@m>1) { my %fair; for my $o (@s) { next if $o->{x} || !@{$o->{y}} || ref $o->{y}[0] || $settled{$t}{$o->{c}} || !defined $o->{ap}; my $e=($o->{b}//$SEASON+1)-1; $e=$o->{a} if $e<$o->{a}; my @out=grep{!$pl{$o->{c}}{$_}}$o->{a}..$e; next unless @out; my $f=$o->{ap}*(1-@out/($e-$o->{a}+1)); $fair{$o->{c}}=$f if $o->{ap}<=46*@out && $f<15 }
      my @keep=grep{!exists $fair{$_->{c}}}@s; if (!@keep && $listed{$t} && @s) { my ($best)=sort{$fair{$b->{c}}<=>$fair{$a->{c}}}@s; delete $fair{$best->{c}}; @keep=grep{!exists $fair{$_->{c}}}@s } $n{thin}+=@s-@keep; push @m,map{{c=>$_->{c},a=>$_->{a},b=>$_->{b},loan=>$_->{loan}}}grep{exists $fair{$_->{c}}}@s; $all=0 if @keep<@s; @s=@keep }
    # everyone on Wikipedia's list has played in the Premier League, so if there is only one place it can have been, it was there
    if (!@s && @m==1 && $listed{$t}) { my $o=$m[0]; my @ys=grep{$pl{$o->{c}}{$_}}$o->{a}-1,$o->{b}//(); push @s,{%$o,ap=>1,g=>JSON::PP::null,x=>0,y=>@ys==1?\@ys:[]}; @m=(); $n{onlyplace}++ }
    @s=() if !$listed{$t} && !$settled{$t} && !grep{ref $_->{y}[0]}@s; # not on the list, and no season record either
    if (!@s) { $n{nospell}++; push @doubt,"$t: no Premier League spell found"; next }
    my $w=$wd{$q}||{}; my @g=grp(plain(($i{position}//'')=~s{<br[^>]*>}{, }gir)); @g=grp(join ',',split /\|/,$w->{pos}//'') unless @g; @g=grp(($x=~/played (?:primarily |mainly )?as an? ([^.]*)/)[0]//'') unless @g; if (!@g) { $n{noposition}++; push @doubt,"$t: no position"; next }
    my ($nat,@caps); for my $k (reverse 1..12) { my $raw=$i{"nationalteam$k"}//""; my $v=plain($raw); next unless $v; my ($lt)=$raw=~/\[\[([^|\]]+?)(?: men's)? national (?:football|soccer|association football) team/; $v=$lt if $lt && $v!~/U-?\d\d|olympic|\bB\b|\bXI\b/i;
      next if $v=~/Sardinia|Asturias|Matabeleland|Martinique|French Guiana|Guadeloupe|Football League|\bSFA\b|arena|indoor|Padania/i; next if $v=~/Basque|Euskal|Catalonia|Galicia|Andalusia|Brittany|Corsica|Great Britain|Community/i; next if $v=~/U-?\d\d|under|olympic|\bB\b|\bXI\b|futsal|beach|youth|amateur|schoolboy|\bC\b/i; $v=~s/\s*\(.*//; $nat//=$v; push @caps,$v unless (" $v; ".plain($raw))=~/$SIDE/i }
    if(!$nat){ for my $k (reverse 1..12) { my $v=plain($i{"nationalteam$k"}); if ($v=~/^([A-Z][A-Za-z .&-]*?)\s+(?:U-?\d\d|Under|B\b|C\b|Schoolboys|Youth)/) { $nat=$1; last } } }
    $nat=country($nat) if $nat; # a side like a Football League XI is no country, so look elsewhere
    if(!$nat && $x=~/\{\{short description\|\s*(English|Scottish|Welsh|Northern Irish|Irish|French|Spanish|Dutch|German|Italian|Portuguese|Brazilian|Argentine)\b(?!-)/i) { $nat={english=>"England",scottish=>"Scotland",welsh=>"Wales","northern irish"=>"Northern Ireland",irish=>"Republic of Ireland",french=>"France",spanish=>"Spain",dutch=>"Netherlands",german=>"Germany",italian=>"Italy",portuguese=>"Portugal",brazilian=>"Brazil",argentine=>"Argentina"}->{lc $1} }
    if(!$nat){ my @c=@{$w->{sn}||[]}; @c=grep{!/United Kingdom/}@{$w->{nat}||[]} unless @c; $nat=$c[0] if @c==1; }
    if(!$nat && $x=~/is an? (?:former |retired )?(?:professional )?(English|Scottish|Welsh|Northern Irish|Irish) /) { $nat={English=>"England",Scottish=>"Scotland",Welsh=>"Wales","Northern Irish"=>"Northern Ireland",Irish=>"Republic of Ireland"}->{$1} }
    (my $name=$t)=~s/ \(.*\)$//;
    $nat=country($nat) if $nat;
    # Everyone they've played a full international for counts, not only the latest. Countries that no longer exist are left out,
    # because they don't say which of today's countries someone was from.
    my %cap; my @o=grep{$_ && $_ ne ($nat//'') && !$cap{$_}++}map{country($_)}grep{!/Yugoslavia|Serbia and Montenegro|Soviet|Czechoslovakia|\bCIS\b|Commonwealth/}@caps;
    my %p=(t=>$t,n=>$name,k=>($w->{links}//1)+0,p=>\@g,s=>\@s); $p{c}=$nat if $nat; $p{o}=\@o if @o; $p{m}=[map{[$_->{c},$_->{a},$_->{b}]}@m] if @m;
    if ($all) { $p{A}=$p{G}=0; $p{A}+=$_->{ap},$p{G}+=$_->{g} for @s }
    $n{total}++ if $all; $n{tables}++ if grep{ref $_->{y}[0]}@s; $n{maybe}+=@m; $n{spells}+=@s; $n{exact}+=grep{$_->{x}}@s; push @out,\%p } }
# Sourced career totals for the 100-goal club: fills the ones withheld above, and checks the ones we computed.
my %ttl; my @rows=split /^\|-.*$/m, slurp("tools/raw/club100.json")->{query}{pages}[0]{revisions}[0]{slots}{main}{content}; my %h100;
for (@rows) { next unless /data-sort-value=.*?\[\[([^|\]]+)/; my $who=$1; my $r=$_; $r=~s{<ref.*?(?:</ref>|/>)}{}gs; $r=~s{''+}{}g; my @num=$r=~/^\|\s*(?:[^|\n]*\|)?\s*(\d+)\s*(?:\{\{.*)?$/mg; @num=@num[-2,-1] if @num>2; $h100{$who}=[@num[0,1]] if @num>=2 }
for my $p (@out) { my $t=delete $p->{t}; $ttl{0+$p}=$t; my $v=$h100{$t} or next; if (defined $p->{G}) { print "100 club ",($p->{G}==$v->[0]&&$p->{A}==$v->[1]?"agrees":"DIFFERS"),": $t ours $p->{G}/$p->{A} list $v->[0]/$v->[1]\n"; if (!grep{ref $_->{b}}@{$p->{s}}) { ($p->{G},$p->{A})=map{$_+0}@$v; if (@{$p->{s}}==1) { my $o=$p->{s}[0]; ($o->{g},$o->{ap})=map{$_+0}@$v } } } else { $p->{G}=$v->[0]+0; $p->{A}=$v->[1]+0; print "100 club filled: $t $v->[0]/$v->[1]\n" } }
# a second country only counts if it's a real one, which drops school and reserve sides: it must be someone's main country
{ my %real=map{($_->{c}//'')=>1}@out; for (@out) { next unless $_->{o}; my @o=grep{$real{$_}}@{$_->{o}}; if (@o) { $_->{o}=\@o } else { delete $_->{o} } } }
@out=sort{$b->{k}<=>$a->{k}||$a->{n} cmp $b->{n}}@out;
# two people with one name get their main club added, then their country, then their first season
for my $add (sub{(sort{(ref $b->{ap}?0:$b->{ap})<=>(ref $a->{ap}?0:$a->{ap})}@{$_[0]{s}})[0]{c}},sub{$_[0]{c}//'?'},sub{$_[0]{s}[0]{a}}) { my %dup; push @{$dup{$_->{n}}},$_ for @out; for my $l (grep{@$_>1}values %dup) { for (@$l) { my $v=$add->($_); $_->{n}=~s/\)$/, $v)/ or $_->{n}.=" ($v)" } } }
{ open my $f,">:utf8","tools/raw/names.tsv" or die; print $f "$ttl{0+$_}\t$_->{n}\n" for @out }
for my $t (keys %settled) { for (keys %{$settled{$t}}) { print "settled.tsv: nobody called $t\n" unless $usedfix{"$t $_"} } }
{ open my $f,">:utf8","tools/raw/doubts.txt" or die; print $f "$_\n" for sort @doubt }
my $js=JSON::PP->new->utf8->canonical; open my $o,">:raw","tools/raw/players.json" or die;
print $o "[\n",join(",\n",map{ my %r=%$_; $r{s}=[map{[@{$_}{qw(c a b ap g x y)}]}@{$_->{s}}]; $js->encode(\%r) }@out),"\n]\n"; close $o;
print scalar(@out)," players; ",join(', ',map{"$_ $n{$_}"}sort keys %n),"\n";
