# Reads Wikipedia markup: plain text, club names, and season-by-season career tables.
package Wiki; use strict; use warnings; use utf8; use Exporter 'import'; our @EXPORT=qw(plain cname %short seasons_table);
our %short=('AFC Bournemouth'=>'Bournemouth','Brighton & Hove Albion'=>'Brighton','Wolverhampton Wanderers'=>'Wolves','West Bromwich Albion'=>'West Brom','Tottenham Hotspur'=>'Tottenham','Queens Park Rangers'=>'QPR','Manchester United'=>'Man United','Manchester City'=>'Man City','Newcastle United'=>'Newcastle','West Ham United'=>'West Ham','Nottingham Forest'=>"Nott'm Forest",'Sheffield Wednesday'=>'Sheff Wed','Sheffield United'=>'Sheff United','Blackburn Rovers'=>'Blackburn','Bolton Wanderers'=>'Bolton','Leicester City'=>'Leicester','Leeds United'=>'Leeds','Norwich City'=>'Norwich','Coventry City'=>'Coventry','Stoke City'=>'Stoke','Swansea City'=>'Swansea','Hull City'=>'Hull','Cardiff City'=>'Cardiff','Birmingham City'=>'Birmingham','Bradford City'=>'Bradford','Charlton Athletic'=>'Charlton','Wigan Athletic'=>'Wigan','Oldham Athletic'=>'Oldham','Derby County'=>'Derby','Ipswich Town'=>'Ipswich','Swindon Town'=>'Swindon','Luton Town'=>'Luton','Huddersfield Town'=>'Huddersfield');
# Brackets are kept, because Liverpool F.C. (Montevideo) is another club.
# cname('Chelsea F.C.') is 'Chelsea', the short name used everywhere in the game
my %nick=('West Bromich Albion'=>'West Brom','Spurs'=>'Tottenham','Manchester Utd'=>'Man United','Wolverhampton'=>'Wolves','Brighton and Hove Albion'=>'Brighton','Brighton & Hove'=>'Brighton','Bournemouth'=>'Bournemouth','Wimbledon'=>'Wimbledon','Hull City Tigers'=>'Hull');
sub cname { my $n=shift; $n=~s{[\x{200e}\x{200f}\x{feff}]}{}g; $n=~s{ Football Club$}{}; $n=~s{_}{ }g; $n=~s{#.*}{}; $n=~s{\s+}{ }g; $n=~s{^ | $}{}g; $n=~s{\s*\(loan\)$}{}i; return $n if $n=~m{\(}; return "Bournemouth" if $n=~m{^A\.?F\.?C\.? Bournemouth$}; $n=~s{(?:\s+A\.?)?\s*F\.? ?C\.?$}{}i; $short{$n}//$nick{$n}//$n }
sub plain { my $t=shift//''; $t=~s/<!--.*?-->//gs; $t=~s/<ref[^>]*\/>//g; $t=~s/<ref.*?<\/ref>//gs; $t=~s/\{\{0\|?\d*\}\}//g; $t=~s/\{\{(?:nowrap|nobr|nobold|hlist|ubl|plainlist|small|center)\|((?:[^{}]|\{\{[^{}]*\}\})*)\}\}/$1/gi; $t=~s/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/$1/g; 1 while $t=~s/\{\{[^{}]*\}\}//g; $t=~s/<[^>]+>/ /g; $t=~s/'''?//g; $t=~s/&nbsp;/ /g; $t=~s/&ndash;/–/g; $t=~s/\s+/ /g; $t=~s/^ | $//g; $t }
# A wikitext table -> rows of cells, with row and column spans filled in. Each cell is [text, is it a heading].
sub grid { my $t=shift; my (@rows,@carry); $t=~s/^\{\|[^\n]*//; $t=~s/\n\|\}.*//s;
  for my $r (split /\n\|-[^\n]*/,$t) { next if $r!~/\S/; my @cells; $r=~s/^\s*\|\+[^\n]*(?:\n(?![|!])[^\n]*)*//;
    for my $l (split /\n(?=[|!])/,"\n$r") { next unless $l=~s/^\s*([|!])//; my $h=$1 eq '!';
      # a cell separator inside a link or template is not a separator
      my $d=0; my $cur=''; my @p; my @tok=split /(\{\{|\}\}|\[\[|\]\]|\|\||!!)/,$l; for (@tok) { if ($_ eq '{{'||$_ eq '[[') {$d++} elsif ($_ eq '}}'||$_ eq ']]') {$d-- if $d} if (!$d && ($_ eq '||' || ($_ eq '!!' && $h))) { push @p,$cur; $cur=''; next } $cur.=$_ } push @p,$cur;
      for my $c (@p) { my ($rs,$cs)=(1,1); if ($c=~/^((?:[^|\[\{]|\{\{[^{}]*\}\})*)\|(?!\|)(.*)$/s) { my ($a,$b)=($1,$2); if ($a=~/=|^\s*$/ || $a=~/scope|style|align|nowrap/i) { $rs=$1 if $a=~/rowspan\s*=\s*"?'?\s*(\d+)/i; $cs=$1 if $a=~/colspan\s*=\s*"?'?\s*(\d+)/i; $c=$b } } $cs=30 if $cs>30; push @cells,[$c,$h,$rs,$cs] } }
    my @out; my $i=0; my $col=0;
    while ($i<@cells || grep{$_ && $_->[1]>0}@carry[$col..$#carry]) { if ($carry[$col] && $carry[$col][1]>0) { $out[$col]=$carry[$col][0]; $carry[$col][1]--; $col++; next } last if $i>=@cells && !grep{$_ && $_->[1]>0}@carry[$col..$#carry]; if ($i>=@cells) { $col++; next }
      my ($c,$h,$rs,$cs)=@{$cells[$i++]}; for (1..$cs) { $out[$col]=[$c,$h]; $carry[$col]=[[$c,$h],$rs-1] if $rs>1; $col++ } last if $col>60 }
    push @rows,\@out if @out } @rows }
# Every season row in a career section: [club, season's start year, division, league games, league goals].
sub seasons_table { my $s=shift//''; my @out;
  while ($s=~/(^\{\|.*?^\|\})/gms) { my @r=grid($1); my @h; while (@r && !grep{$_ && plain($_->[0])=~m{^\d{4}(?:\s*[–/-]\s*\d{2,4})?\b}}@{$r[0]}) { push @h,shift @r; last if @h>5 } next unless @h && @r;
    my $w=0; for (@h) { $w=@$_ if @$_>$w } my @t=map{ my $c=$_; [map{ $_->[$c]?lc plain($_->[$c][0]):'' }@h] }0..$w-1;
    my ($sc,$cc,$dc,$ac,$gc); for my $c (0..$#t) { my $all=join ' ',@{$t[$c]}; my ($last)=grep{length}reverse @{$t[$c]}; $last//='';
      if (!defined $sc && $all=~/season|^year/) { $sc=$c; next } if (!defined $cc && $all=~/club|team/ && $last!~/^apps?|^goals?/) { $cc=$c; next }
      if (!defined $dc && !defined $ac && ($last=~/^(?:division|league|competition|level|tier)/)) { $dc=$c; next }
      if (!defined $ac && $last=~/^(?:apps?|appearances|pld|a|games|matches|caps)\b/) { $ac=$c; next } if (defined $ac && !defined $gc && $last=~/^(?:goals?|gls|g)\b/) { $gc=$c } }
    next unless defined $sc && defined $cc && defined $ac; next if ($t[$ac][0]//'')=~/cup|europe|continental|international|national team/;
    # a row that lumps several seasons together makes the table useless for this
    next if grep{ my ($p,$q)=plain($_->[$sc]?$_->[$sc][0]:'')=~/^(\d{4})\s*[–\/-]\s*(\d{2,4})\b/; defined $q && ($q%100)!=(($p+1)%100) }@r;
    for my $r (@r) { my $y=plain($r->[$sc]?$r->[$sc][0]:''); my ($a)=$y=~/^(\d{4})\s*[–\/-]\s*\d{2,4}\b/ or next; my $raw=$r->[$cc]?$r->[$cc][0]:''; my ($link)=$raw=~/\[\[([^|\]]+)/; $link//=plain($raw); $link=~s/\s*\(loan\)//i; next if $link=~/^\s*$|total/i;
      my $num=sub { my $v=plain($_[0]?$_[0][0]:''); $v=~s/[,\s]//g; $v=~/^\(?(\d+)/?$1+0:$v=~/^[–—-]/?0:undef }; my $ap=$num->($r->[$ac]); next unless defined $ap && $ap<=60; # more games than a season holds: a garbled cell
      push @out,[cname($link),$a+0,defined $dc?plain($r->[$dc]?$r->[$dc][0]:''):'',$ap,defined $gc?$num->($r->[$gc]):undef,$raw=~/loan/i?1:0] } }
  @out }
1;
